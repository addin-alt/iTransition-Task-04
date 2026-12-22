using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Caching.Memory;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddMemoryCache();

builder.Services.AddHttpClient<GeminiService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(30);
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;

    options.AddFixedWindowLimiter("ai-help", limiter =>
    {
        limiter.PermitLimit = 5;
        limiter.Window = TimeSpan.FromMinutes(1);
        limiter.QueueLimit = 0;
        limiter.AutoReplenishment = true;
    });
});

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRateLimiter();

app.MapPost("/api/start", (StartRequest request, IMemoryCache cache) =>
{
    var moves = request.Moves;

    if (moves is null || moves.Length < 3 || moves.Length % 2 == 0)
        return Results.BadRequest(new
        {
            error = "Use an odd number of moves, minimum 3."
        });

    if (moves.Any(string.IsNullOrWhiteSpace))
        return Results.BadRequest(new
        {
            error = "Move names cannot be empty."
        });

    moves = moves.Select(m => m.Trim()).ToArray();

    if (moves.Distinct(StringComparer.OrdinalIgnoreCase).Count()
        != moves.Length)
        return Results.BadRequest(new
        {
            error = "Move names must be unique."
        });

    var roundId = Guid.NewGuid();
    var computer = GameService.GetComputerMove(moves.Length);
    var key = FairnessService.GenerateKey();

    var hmac = FairnessService.GenerateHmac(
        moves[computer], key
    );

    var round = new GameRound(moves, computer, key, hmac);

    cache.Set(roundId, round, TimeSpan.FromMinutes(10));

    return Results.Ok(new
    {
        roundId,
        hmac
    });
});

app.MapPost("/api/play", (PlayRequest request, IMemoryCache cache) =>
{
    if (!cache.TryGetValue<GameRound>(request.RoundId, out var round)
        || round is null)
        return Results.BadRequest(new
        {
            error = "Round expired or already played."
        });

    if (request.PlayerMove is not int player
        || player < 0 || player >= round.Moves.Length)
        return Results.BadRequest(new
        {
            error = "Invalid player move."
        });

    lock (round)
    {
        if (!cache.TryGetValue<GameRound>(request.RoundId, out var active)
            || !ReferenceEquals(active, round))
            return Results.BadRequest(new
            {
                error = "Round expired or already played."
            });

        cache.Remove(request.RoundId);
    }

    var result = GameService.GetResult(
        player,
        round.ComputerMove,
        round.Moves.Length
    );

    return Results.Ok(new
    {
        playerMove = round.Moves[player],
        computerMove = round.Moves[round.ComputerMove],
        result,
        key = Convert.ToHexStringLower(round.Key),
        hmac = round.Hmac
    });
});

app.MapPost("/api/help", async (
    HelpRequest request,
    GeminiService gemini,
    CancellationToken cancellationToken) =>
{
    var question = request.Question?.Trim();
    var moves = request.Moves;

    if (string.IsNullOrWhiteSpace(question)
        || question.Length > 500)
        return Results.BadRequest(new
        {
            error = "Enter a question of 1-500 characters."
        });

    if (moves is null
        || moves.Length < 3
        || moves.Length % 2 == 0
        || moves.Any(string.IsNullOrWhiteSpace))
        return Results.BadRequest(new
        {
            error = "Invalid game configuration."
        });

    moves = moves.Select(m => m.Trim()).ToArray();

    if (moves.Distinct(StringComparer.OrdinalIgnoreCase)
        .Count() != moves.Length)
        return Results.BadRequest(new
        {
            error = "Move names must be unique."
        });

    if (moves.Sum(m => (long)m.Length) > 4000
        || moves.Length > 101)
        return Results.BadRequest(new
        {
            error = "Configuration is too large for AI help."
        });

    try
    {
        var answer = await gemini.AskAsync(
            question, moves, cancellationToken
        );

        return Results.Ok(new { answer });
    }
    catch (InvalidOperationException error)
    {
        return Results.Json(
            new { error = error.Message },
            statusCode: 503
        );
    }
    catch (Exception)
    {
        return Results.Json(
            new { error = "AI assistant unavailable. Try again later." },
            statusCode: 503
        );
    }
}).RequireRateLimiting("ai-help");

app.Run();
