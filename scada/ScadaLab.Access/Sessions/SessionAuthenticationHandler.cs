using System.Data.Common;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ScadaLab.Access.Sessions;

/// <summary>
/// Turns the cookie of a request into its user (ADR-0044). Without one ASP.NET Core answers 401, and 403 when the user may
/// not: never a redirect to a login page, the browser side decides what to show.
/// </summary>
internal sealed class SessionAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder, SessionStore sessions)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "Session";

    /// <summary>One claim of this type for each permission of the user.</summary>
    public const string PermissionClaim = "permission";

    /// <summary>With <c>__Host-</c> the browser takes it only with Secure, for this host alone and for every path (RFC 6265bis).</summary>
    public const string CookieName = "__Host-scada-session";

    /// <summary>
    /// JavaScript cannot read it, and no other site can make the browser send it. It outlives the browser: a console that
    /// restarts is still logged in. Chrome keeps a cookie for at most 400 days.
    /// </summary>
    public static CookieOptions CookieOptions => new()
    {
        HttpOnly = true, Secure = true, SameSite = SameSiteMode.Strict, Path = "/", MaxAge = TimeSpan.FromDays(400),
    };

    protected override Task<AuthenticateResult> HandleAuthenticateAsync() => Task.FromResult(Authenticate());

    private AuthenticateResult Authenticate()
    {
        if (Request.Cookies[CookieName] is not { Length: > 0 } key) return AuthenticateResult.NoResult();

        try
        {
            if (sessions.Find(key) is not { } user) return AuthenticateResult.Fail("No such session.");

            Claim[] claims =
            [
                new(ClaimTypes.NameIdentifier, user.Id.ToString(System.Globalization.CultureInfo.InvariantCulture)),
                new(ClaimTypes.Name, user.Name),
                .. RolePermissions.Of(user.Roles).Select(permission => new Claim(PermissionClaim, permission)),
            ];
            return AuthenticateResult.Success(new(new(new ClaimsIdentity(claims, SchemeName)), SchemeName));
        }
        catch (DbException exception) // Closed when in doubt.
        {
            Logger.LogError(exception, "Access: cannot read the sessions, the request counts as not logged in");
            return AuthenticateResult.Fail(exception);
        }
    }
}
