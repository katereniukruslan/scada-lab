namespace ScadaLab.Access;

/// <summary>Somebody whose password was right. Never carries the password or its hash.</summary>
/// <param name="Id">Never used again for another user.</param>
/// <param name="Login">What the user types, in small letters.</param>
/// <param name="Name">What people read, e.g. in the log of alarms.</param>
/// <param name="Roles">May be empty: then nothing is allowed.</param>
internal sealed record User(long Id, string Login, string Name, IReadOnlyList<Role> Roles);
