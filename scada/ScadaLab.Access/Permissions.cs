namespace ScadaLab.Access;

/// <summary>The permissions an endpoint can ask for (ADR-0044). One is added together with the first endpoint that needs it.</summary>
internal static class Permissions
{
    public const string PlantRead = "plant.read";
    public const string AlarmsAcknowledge = "alarms.acknowledge";

    /// <summary>What a module may write into <c>RequireAuthorization</c>; any other name is an error at the first request.</summary>
    public static readonly IReadOnlyList<string> All = [PlantRead, AlarmsAcknowledge];
}
