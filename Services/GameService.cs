using System.Security.Cryptography;

public static class GameService
{
    public static string GetResult(
        int player, int computer, int count)
    {
        if (count < 3 || count % 2 == 0)
            throw new ArgumentException("Invalid move count.");

        if (player < 0 || player >= count ||
            computer < 0 || computer >= count)
            throw new ArgumentException("Invalid move.");

        int difference = (player - computer + count) % count;

        if (difference == 0)
            return "Draw";

        return difference <= count / 2
            ? "Win"
            : "Lose";
    }

    public static int GetComputerMove(int count)
    {
        return RandomNumberGenerator.GetInt32(count);
    }
}
