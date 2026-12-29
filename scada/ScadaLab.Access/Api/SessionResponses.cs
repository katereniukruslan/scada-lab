using System.ComponentModel;

namespace ScadaLab.Access.Api;

internal sealed record LoginRequest(string Login, string Password);

internal sealed record SessionResponse(
    [property: Description("The name of the user, for people.")] string Name,
    [property: Description("What the user may do, e.g. alarms.acknowledge. Only to decide what to show: the server checks every request itself.")]
    IReadOnlyList<string> Permissions);
