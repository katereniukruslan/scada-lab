using System.Net.Sockets;
using Microsoft.Extensions.Logging;
using Opc.Ua;
using Opc.Ua.Client;
using ScadaLab.Acquisition.Polling;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.OpcUa;

/// <summary>
/// An OPC UA server behind the protocol-neutral <see cref="IDeviceReader"/> port: tag names in,
/// <see cref="ReadOutcome"/> out; sessions, NodeIds and status codes stay inside the adapter.
/// </summary>
/// <remarks>
/// Polls with one Read of all nodes per period (ADR-0038), so the quality rules are the same as for Modbus.
/// Subscriptions (report by exception from the server) are a later step of that decision.
/// Design: a recovery point per call — a communication failure becomes <see cref="ReadOutcome.CommFailed"/>,
/// and the NodeIds are resolved again after it, because a restarted server may number its namespaces differently.
/// </remarks>
internal sealed class OpcUaServerReader : IDeviceReader, IAsyncDisposable
{
    private readonly OpcUaServerOptions _server;
    private readonly OpcUaSessions _sessions;
    private readonly ILogger _logger;

    private ManagedSession? _session;

    // Tag name → NodeId, for the current session; null until resolved. A tag missing here was not found.
    private Dictionary<string, NodeId>? _nodes;
    private string? _lastFailure;

    // Tag name → the status logged last, so a lasting problem is one line and not one per poll.
    private readonly Dictionary<string, uint> _loggedStatus = new(StringComparer.Ordinal);

    public OpcUaServerReader(OpcUaServerOptions server, OpcUaSessions sessions, ILogger logger)
    {
        _server = server;
        _sessions = sessions;
        _logger = logger;
        Tags = server.Tags.Select(t => new TagDefinition(t.Name, t.Unit)).ToList();
    }

    public string Name => _server.Name;

    public string Endpoint => $"OPC UA {_server.EndpointUrl}";

    public TimeSpan PollPeriod => _server.PollPeriod;

    public IReadOnlyList<TagDefinition> Tags { get; }

    /// <summary>Reads <c>Server/ServerStatus/State</c>: the link check of an OPC UA server.</summary>
    public async Task<HeartbeatReading> ReadHeartbeatAsync(CancellationToken cancellationToken)
    {
        try
        {
            var value = (await ReadValuesAsync([VariableIds.Server_ServerStatus_State], cancellationToken))[0];
            var link = OpcUaStatus.ToLink(value.StatusCode.Code, AsInt32(value.WrappedValue.AsBoxedObject()));
            switch (link)
            {
                case HeartbeatReading.NoAnswer:
                    Failed($"server state {value.WrappedValue.AsBoxedObject()}");
                    _nodes = null;
                    break;
                case HeartbeatReading.Rejected:
                    Failed($"ServerStatus/State unreadable: {value.StatusCode}");
                    break;
                default:
                    Answered();
                    break;
            }

            return link;
        }
        catch (Exception ex) when (IsCommunicationFailure(ex, cancellationToken))
        {
            Lost(ex);
            return new HeartbeatReading.NoAnswer();
        }
    }

    public async Task<IReadOnlyDictionary<string, ReadOutcome>> ReadTagsAsync(CancellationToken cancellationToken)
    {
        try
        {
            var nodes = await NodesAsync(cancellationToken);
            var found = Tags.Where(tag => nodes.ContainsKey(tag.Name)).ToList();
            var outcomes = Tags.ToDictionary(tag => tag.Name, ReadOutcome (_) => new ReadOutcome.Rejected(), StringComparer.Ordinal);
            if (found.Count > 0)
            {
                // The results come in the order of the request [UA Part 4 5.11.2].
                var values = await ReadValuesAsync([.. found.Select(tag => nodes[tag.Name])], cancellationToken);
                for (var i = 0; i < found.Count; i++)
                {
                    var (tag, value) = (found[i], values[i]);
                    outcomes[tag.Name] = ReadOutcome.Of(() => ToOutcome(tag, value));
                }
            }

            return outcomes;
        }
        catch (Exception ex) when (IsCommunicationFailure(ex, cancellationToken))
        {
            Lost(ex);
            return Tags.ToDictionary(tag => tag.Name, ReadOutcome (_) => new ReadOutcome.CommFailed(), StringComparer.Ordinal);
        }
    }

    private ReadOutcome ToOutcome(TagDefinition tag, DataValue value)
    {
        var source = value.SourceTimestamp;
        var outcome = OpcUaStatus.ToOutcome(
            value.StatusCode.Code,
            value.WrappedValue.AsBoxedObject(),
            source.IsNull ? null : new DateTimeOffset(DateTime.SpecifyKind(source.ToDateTime(), DateTimeKind.Utc)));

        if (outcome is not (ReadOutcome.Rejected or ReadOutcome.SourceFailed))
        {
            _loggedStatus.Remove(tag.Name);
        }
        else if (!_loggedStatus.TryGetValue(tag.Name, out var logged) || logged != value.StatusCode.Code)
        {
            _loggedStatus[tag.Name] = value.StatusCode.Code;
            _logger.LogWarning("{Tag}: {Server} answered {Status}, value {Value}",
                tag.Name, _server.Name, value.StatusCode, value.WrappedValue);
        }

        return outcome;
    }

    private async Task<IReadOnlyList<DataValue>> ReadValuesAsync(NodeId[] nodes, CancellationToken cancellationToken)
    {
        var session = await SessionAsync(cancellationToken);
        using var timeout = Timeout(cancellationToken);

        // maxAge 0: the value should be fresh from the source rather than from a cache (OPC 10000-4 Read; to verify).
        var response = await session.ReadAsync(null, 0, TimestampsToReturn.Both,
            nodes.Select(node => new ReadValueId { NodeId = node, AttributeId = Attributes.Value }).ToArray(), timeout.Token);
        return [.. response.Results];
    }

    private async Task<ManagedSession> SessionAsync(CancellationToken cancellationToken)
    {
        if (_session is not null)
        {
            // The managed session reconnects by itself after a lost link (the stack's ManagedSession).
            return _session;
        }

        using var timeout = Timeout(cancellationToken);
        _session = await _sessions.ConnectAsync(_server.EndpointUrl, timeout.Token);
        _nodes = null;
        return _session;
    }

    // TranslateBrowsePathsToNodeIds once per session (or after a failure) for every configured tag.
    private async Task<Dictionary<string, NodeId>> NodesAsync(CancellationToken cancellationToken)
    {
        if (_nodes is not null)
        {
            return _nodes;
        }

        var session = await SessionAsync(cancellationToken);
        var nodes = new Dictionary<string, NodeId>(StringComparer.Ordinal);
        var ns = session.NamespaceUris.GetIndex(_server.NamespaceUri);
        if (ns < 0)
        {
            _logger.LogWarning("{Server}: namespace {Namespace} not found on the server", _server.Name, _server.NamespaceUri);
            return _nodes = nodes;
        }

        var tags = _server.Tags;
        var paths = tags.Select(t => new BrowsePath
        {
            StartingNode = ObjectIds.ObjectsFolder,
            RelativePath = new RelativePath
            {
                Elements = BrowsePathNames.Split(t.BrowsePath)!.Select(name => new RelativePathElement
                {
                    ReferenceTypeId = ReferenceTypeIds.HierarchicalReferences,
                    IsInverse = false,
                    IncludeSubtypes = true,
                    TargetName = new QualifiedName(name, (ushort)ns),
                }).ToArray(),
            },
        }).ToArray();

        using var timeout = Timeout(cancellationToken);
        var response = await session.TranslateBrowsePathsToNodeIdsAsync(null, paths, timeout.Token);
        for (var i = 0; i < tags.Count; i++)
        {
            var result = response.Results[i];
            if (StatusCode.IsGood(result.StatusCode) && result.Targets.Count > 0)
            {
                nodes[tags[i].Name] = ExpandedNodeId.ToNodeId(result.Targets[0].TargetId, session.NamespaceUris);
            }
            else
            {
                _logger.LogWarning("{Tag}: browse path {Path} not found on {Server} ({Status})",
                    tags[i].Name, tags[i].BrowsePath, _server.Name, result.StatusCode);
            }
        }

        return _nodes = nodes;
    }

    private CancellationTokenSource Timeout(CancellationToken cancellationToken)
    {
        var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(_server.RequestTimeout);
        return timeout;
    }

    private void Lost(Exception ex)
    {
        _nodes = null;
        Failed(ex is OperationCanceledException ? $"no answer within {_server.RequestTimeout.TotalSeconds:0.#} s" : ex.Message);
    }

    // Only changes are logged: a lost server would otherwise write a line per tag and second.
    private void Failed(string reason)
    {
        if (_lastFailure != reason)
        {
            _logger.LogWarning("{Server}: link down ({Reason})", _server.Name, reason);
            _lastFailure = reason;
        }
    }

    private void Answered()
    {
        if (_lastFailure is not null)
        {
            _logger.LogInformation("{Server}: link up", _server.Name);
            _lastFailure = null;
        }
    }

    // A timeout is our own cancellation; shutdown (the caller's token) is not a failure and goes up.
    private static bool IsCommunicationFailure(Exception ex, CancellationToken cancellationToken) => ex switch
    {
        OperationCanceledException => !cancellationToken.IsCancellationRequested,
        ServiceResultException or SocketException or IOException or TimeoutException
            or ObjectDisposedException or InvalidOperationException => true,
        _ => false,
    };

    private static int? AsInt32(object? value) => value switch
    {
        int i => i,
        ServerState s => (int)s,
        _ => null,
    };

    public async ValueTask DisposeAsync()
    {
        if (_session is not null)
        {
            await _session.DisposeAsync();
            _session = null;
        }
    }

    public void Dispose() => DisposeAsync().AsTask().GetAwaiter().GetResult();
}
