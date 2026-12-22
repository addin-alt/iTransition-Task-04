using System.Security.Cryptography;
using System.Text;

public static class FairnessService
{
    public static byte[] GenerateKey()
    {
        return RandomNumberGenerator.GetBytes(32);
    }

    public static string GenerateHmac(string move, byte[] key)
    {
        var message = Encoding.UTF8.GetBytes(move);
        var hash = HMACSHA256.HashData(key, message);

        return Convert.ToHexStringLower(hash);
    }
}
