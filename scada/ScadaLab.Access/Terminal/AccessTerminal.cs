using System.Globalization;
using Microsoft.Extensions.DependencyInjection;
using ScadaLab.Access.Storage;

// In the namespace of the module, like the other entry points.
namespace ScadaLab.Access;

/// <summary>Users and the audit log from the terminal of the server, until a screen needs them (ADR-0044).</summary>
public static class AccessTerminal
{
    private const string Usage = """
        users add <login> --name <name> [--role Viewer|Operator|Engineer]...   asks for the password
        users list
        users disable <login>
        audit                                                                 the last 50 lines, UTC
        """;

    /// <summary>Whether the program was started for a command and not as the server.</summary>
    public static bool IsCommand(string[] args) => args is ["users" or "audit", ..];

    /// <summary>Runs the command. The server may run at the same time.</summary>
    /// <returns>The exit code: 0 done, 1 refused, 2 not understood.</returns>
    public static int Run(string[] args, IServiceProvider services)
    {
        ArgumentNullException.ThrowIfNull(args);
        ArgumentNullException.ThrowIfNull(services);

        return Run(args, services.GetRequiredService<UserDirectory>(), Console.Out, ReadPassword);
    }

    internal static int Run(string[] args, UserDirectory users, TextWriter output, Func<string, string> askPassword)
    {
        switch (args)
        {
            case ["users", "add", var login, .. var rest]:
                if (ReadOptions(rest, out var name, out var roles) is { } mistake)
                {
                    output.WriteLine(mistake);
                    return 2;
                }

                var password = askPassword("Password: ");
                if (askPassword("Again: ") != password)
                {
                    output.WriteLine("The passwords differ.");
                    return 1;
                }

                users.Open();
                try
                {
                    var user = users.Add(login, name, password, roles);
                    output.WriteLine($"Added {Describe(user)}");
                    return 0;
                }
                catch (Exception exception) when (exception is ArgumentException or InvalidOperationException)
                {
                    output.WriteLine(exception.Message);
                    return 1;
                }

            case ["users", "list"]:
                users.Open();
                foreach (var (user, isDisabled) in users.List()) output.WriteLine(Describe(user) + (isDisabled ? "  disabled" : ""));
                return 0;

            case ["users", "disable", var login]:
                users.Open();
                var isDone = users.Disable(login);
                output.WriteLine(isDone ? "Disabled. The next request of the user is refused." : "There is no such login.");
                return isDone ? 0 : 1;

            case ["audit"]:
                users.Open();
                foreach (var line in users.LastAuditLines(50))
                {
                    var at = line.At.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);
                    output.WriteLine($"{at}  {line.Event,-12}  {(line.UserId is null ? "unknown login" : $"{line.UserId} {line.UserName}")}  {line.Detail}".TrimEnd());
                }

                return 0;

            default:
                output.WriteLine(Usage);
                return 2;
        }
    }

    private static string Describe(User user) =>
        $"{user.Id}  {user.Login}  {user.Name}  {(user.Roles.Count == 0 ? "no role" : string.Join(", ", user.Roles))}";

    /// <summary>Reads what follows the login. Returns what is wrong, or <c>null</c>.</summary>
    private static string? ReadOptions(string[] args, out string name, out List<Role> roles)
    {
        name = "";
        roles = [];
        for (var i = 0; i < args.Length; i += 2)
        {
            var option = args[i];
            if (option == "--") return "There is a space after \"--\": write --name and --role as one word.";
            if (option is not ("--name" or "--role"))
            {
                return $"Unknown argument \"{option}\". A name with a space goes in quotes: --name \"Anna Nowak\".";
            }

            if (i + 1 == args.Length || args[i + 1].StartsWith("--", StringComparison.Ordinal)) return $"{option} needs a value.";
            var value = args[i + 1];
            if (option == "--name")
            {
                name = value;
                continue;
            }

            // By name only: Enum.TryParse would also take a number.
            var role = Enum.GetValues<Role>().Cast<Role?>()
                .FirstOrDefault(r => string.Equals(r.ToString(), value, StringComparison.OrdinalIgnoreCase));
            if (role is null) return $"There is no role \"{value}\". Roles: {string.Join(", ", Enum.GetNames<Role>())}.";
            roles.Add(role.Value);
        }

        return string.IsNullOrWhiteSpace(name) ? "--name is missing, e.g. --name \"Anna Nowak\"." : null;
    }

    // Never an argument: those stay in the history of the shell and are visible in the list of processes.
    private static string ReadPassword(string prompt)
    {
        if (Console.IsInputRedirected) return Console.ReadLine() ?? "";

        Console.Write(prompt);
        var typed = new System.Text.StringBuilder();
        while (Console.ReadKey(intercept: true) is var key && key.Key != ConsoleKey.Enter)
        {
            if (key.Key == ConsoleKey.Backspace) typed.Length = Math.Max(0, typed.Length - 1);
            else if (!char.IsControl(key.KeyChar)) typed.Append(key.KeyChar);
        }

        Console.WriteLine();
        return typed.ToString();
    }
}
