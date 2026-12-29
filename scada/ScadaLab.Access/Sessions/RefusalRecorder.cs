using System.Data.Common;
using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authorization.Policy;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace ScadaLab.Access.Sessions;

/// <summary>Writes down who asked for something they may not do; the answer itself is the usual 403 (ADR-0044).</summary>
internal sealed class RefusalRecorder(SessionStore sessions, ILogger<RefusalRecorder> logger) : IAuthorizationMiddlewareResultHandler
{
    private readonly AuthorizationMiddlewareResultHandler _usual = new();

    public Task HandleAsync(RequestDelegate next, HttpContext context, AuthorizationPolicy policy, PolicyAuthorizationResult authorizeResult)
    {
        if (authorizeResult.Forbidden && context.User.FindFirstValue(ClaimTypes.NameIdentifier) is { } id)
        {
            try
            {
                sessions.RecordRefusal(
                    long.Parse(id, CultureInfo.InvariantCulture), context.User.Identity?.Name, $"{context.Request.Method} {context.Request.Path}");
            }
            catch (Exception exception) when (exception is DbException or DbUpdateException) // Refused all the same.
            {
                logger.LogError(exception, "Access: cannot write the refusal into the audit log");
            }
        }

        return _usual.HandleAsync(next, context, policy, authorizeResult);
    }
}
