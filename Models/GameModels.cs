public record StartRequest(string[]? Moves);

public record PlayRequest(Guid RoundId, int? PlayerMove);

public record GameRound(
    string[] Moves,
    int ComputerMove,
    byte[] Key,
    string Hmac
);

public record HelpRequest(
    string? Question,
    string[]? Moves
);
