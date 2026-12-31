using System.Data.Common;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using ScadaLab.Access.Api;
using ScadaLab.Access.Sessions;
using ScadaLab.Access.Storage;

namespace ScadaLab.Access;

/// <summary>The REST API of the user's own session (ADR-0044): the OpenAPI document <c>access</c>.</summary>
public static class AccessApi
{
    /// <summary>The OpenAPI document, group and frontend domain name: one name for all of them (ADR-0015).</summary>
    public const string DocumentName = "access";

    /// <summary>
    /// The contract version of the <c>access</c> document (ADR-0018). Raise it with every contract change and add an entry to
    /// <c>docs/api/access-changelog.md</c>.
    /// </summary>
    public const string Version = "2.0.0";

    /// <summary>Every permission there is, for the contract.</summary>
    public static IReadOnlyList<string> PermissionNames => Permissions.All;

    /// <summary>Maps <c>/api/v1/session</c>, in the <c>access</c> document.</summary>
    public static IEndpointRouteBuilder MapAccess(this IEndpointRouteBuilder endpoints)
    {
        ArgumentNullException.ThrowIfNull(endpoints);

        var session = endpoints.MapGroup("/api/v1/session").WithGroupName(DocumentName).WithTags("Access")
            .AllowAnonymous(); // The only way in: everything else asks for a permission (ADR-0044).

        session.MapGet("", GetSession)
            .WithName("GetSession")
            .WithSummary("Who is logged in here, and what the user may do.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        session.MapPost("", LogIn)
            .WithName("LogIn")
            .WithSummary("Logs in, over the present user if there is one. The session is in a cookie that scripts cannot read.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        session.MapDelete("", LogOut)
            .WithName("LogOut")
            .WithSummary("Logs out. No error when nobody is logged in.")
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return endpoints;
    }

    internal static async Task<Results<Ok<SessionResponse>, ProblemHttpResult>> GetSession(ClaimsPrincipal user, HttpContext http)
    {
        if (user.Identity is { IsAuthenticated: true, Name: { } name })
        {
            return TypedResults.Ok(ToResponse(name, user.FindAll(SessionAuthenticationHandler.PermissionClaim).Select(c => c.Value)));
        }

        // "Not known" is not "nobody": the HMI would throw every operator out because of a disk (ADR-0044).
        // The handler keeps its answer for the request, so the file is not read again.
        return (await http.AuthenticateAsync(SessionAuthenticationHandler.SchemeName)).Failure is DbException
            ? Unreadable()
            : TypedResults.Problem("Nobody is logged in.", statusCode: StatusCodes.Status401Unauthorized);
    }

    internal static Results<Ok<SessionResponse>, ProblemHttpResult> LogIn(
        LoginRequest request, HttpContext http, UserDirectory users, SessionStore sessions, ILogger<SessionStore> logger)
    {
        // The JSON reader lets null through.
        if (request.Login is null || request.Password is null)
        {
            return TypedResults.Problem("'login' and 'password' are required.", statusCode: StatusCodes.Status400BadRequest);
        }

        try
        {
            if (users.Verify(request.Login, request.Password) is not { } user)
            {
                sessions.RecordFailure(request.Login);
                if (!users.HasUsers())
                {
                    return TypedResults.Problem("There are no users yet, add one on the server.", statusCode: StatusCodes.Status409Conflict);
                }

                return TypedResults.Problem("The login or the password is wrong.", statusCode: StatusCodes.Status401Unauthorized);
            }

            var key = sessions.Start(user, previousKey: http.Request.Cookies[SessionAuthenticationHandler.CookieName]);
            http.Response.Cookies.Append(SessionAuthenticationHandler.CookieName, key, SessionAuthenticationHandler.CookieOptions);
            return TypedResults.Ok(ToResponse(user.Name, RolePermissions.Of(user.Roles)));
        }
        catch (Exception exception) when (exception is DbException or DbUpdateException)
        {
            return Unavailable(exception, logger);
        }
    }

    internal static Results<NoContent, ProblemHttpResult> LogOut(HttpContext http, SessionStore sessions, ILogger<SessionStore> logger)
    {
        try
        {
            if (http.Request.Cookies[SessionAuthenticationHandler.CookieName] is { Length: > 0 } key) sessions.End(key);
            http.Response.Cookies.Delete(SessionAuthenticationHandler.CookieName, SessionAuthenticationHandler.CookieOptions);
            return TypedResults.NoContent();
        }
        catch (Exception exception) when (exception is DbException or DbUpdateException)
        {
            return Unavailable(exception, logger); // The cookie stays: the session is still alive.
        }
    }

    private static SessionResponse ToResponse(string name, IEnumerable<string> permissions) =>
        new(name, [.. permissions.Order(StringComparer.Ordinal)]);

    private static ProblemHttpResult Unavailable(Exception exception, ILogger logger)
    {
        logger.LogError(exception, "Access: cannot use the file");
        return Unreadable();
    }

    private static ProblemHttpResult Unreadable() =>
        TypedResults.Problem("Users and sessions cannot be read now.", statusCode: StatusCodes.Status503ServiceUnavailable);
}
