using Northward.Auth.Application.DTOs;
using Northward.Auth.Application.Interfaces;
using Northward.Auth.Domain.Entities;
using Northward.Auth.Domain.Exceptions;

namespace Northward.Auth.Application.Services;

public class AuthService : IAuthService
{
    private const string TokenType = "Bearer";

    private readonly IUserRepository _userRepository;
    private readonly IRefreshTokenRepository _refreshTokenRepository;
    private readonly IJwtService _jwtService;

    public AuthService(
        IUserRepository userRepository,
        IRefreshTokenRepository refreshTokenRepository,
        IJwtService jwtService)
    {
        _userRepository = userRepository;
        _refreshTokenRepository = refreshTokenRepository;
        _jwtService = jwtService;
    }

    public async Task<AuthResponseDto> RegisterAsync(RegisterRequestDto request)
    {
        if (await _userRepository.ExistsAsync(request.Email))
            throw new DomainException("A user with this email already exists.");

        // the name's own rules first, so a name that breaks them says so
        // rather than being called taken
        var problem = UsernameRules.Problem(request.Username);
        if (problem is not null)
            throw new DomainException(problem);

        // one traveler to a name, so nobody can pass as someone else on the board
        if (await _userRepository.NameTakenAsync(UsernameRules.Clean(request.Username)))
            throw new DomainException("someone is already walking under that name. please choose another.");

        var passwordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);
        var user = User.Create(request.Username, request.Email, passwordHash);

        await _userRepository.AddAsync(user);
        await _userRepository.SaveChangesAsync();

        return await BuildAuthResponseAsync(user);
    }

    public async Task<AuthResponseDto> LoginAsync(LoginRequestDto request)
    {
        var user = await _userRepository.GetByEmailAsync(request.Email)
            ?? throw new DomainException("Invalid email or password.");

        var now = DateTime.UtcNow;
        if (user.IsLocked(now))
            throw new DomainException("Too many wrong passwords. Try again in 15 minutes.");

        if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            user.RecordFailedLogin(now);
            await _userRepository.SaveChangesAsync();
            throw new DomainException("Invalid email or password.");
        }

        user.RecordLogin();
        await _userRepository.SaveChangesAsync();

        return await BuildAuthResponseAsync(user);
    }

    public async Task<AuthResponseDto> RefreshAsync(RefreshTokenRequestDto request)
    {
        var storedToken = await _refreshTokenRepository.GetByTokenAsync(request.RefreshToken)
            ?? throw new DomainException("Invalid refresh token.");

        if (!storedToken.IsActive)
            throw new DomainException("Refresh token is no longer valid.");

        var user = await _userRepository.GetByIdAsync(storedToken.UserId)
            ?? throw new DomainException("User no longer exists.");

        var newAccessToken = _jwtService.GenerateAccessToken(user);
        var newRefreshToken = _jwtService.GenerateRefreshToken();
        var newRefreshTokenEntity = RefreshToken.Create(user.Id, newRefreshToken.Token, newRefreshToken.ExpiresAt);

        storedToken.Revoke(newRefreshToken.Token);
        _refreshTokenRepository.Update(storedToken);
        await _refreshTokenRepository.AddAsync(newRefreshTokenEntity);
        await _refreshTokenRepository.SaveChangesAsync();

        return new AuthResponseDto(
            AccessToken: newAccessToken.Token,
            RefreshToken: newRefreshToken.Token,
            TokenType: TokenType,
            AccessTokenExpiresAt: newAccessToken.ExpiresAt,
            RefreshTokenExpiresAt: newRefreshToken.ExpiresAt,
            UserId: user.Id,
            Username: user.Username
        );
    }

    public async Task<UserProfileResponseDto> GetCurrentUserAsync(Guid userId)
    {
        var user = await _userRepository.GetByIdAsync(userId)
            ?? throw new DomainException("User not found.");

        return new UserProfileResponseDto(
            UserId: user.Id,
            Username: user.Username,
            Email: user.Email,
            CreatedAt: user.CreatedAt,
            LastLoginAt: user.LastLoginAt
        );
    }

    // The account and every sign-in it has. What the other services hold for
    // this user (travelers, journeys, leaderboard entries) is deleted by them,
    // each at its own DELETE endpoint: whoever calls this calls those first.
    public async Task DeleteAccountAsync(Guid userId, string password)
    {
        var user = await _userRepository.GetByIdAsync(userId)
            ?? throw new DomainException("User not found.");

        if (!BCrypt.Net.BCrypt.Verify(password, user.PasswordHash))
            throw new DomainException("That password isn't right.");

        _userRepository.Remove(user);
        await _userRepository.SaveChangesAsync();
    }

    // every account, newest first: for the admin page, so a player can be
    // reached if they need to be
    public async Task<List<UserProfileResponseDto>> GetAllUsersAsync()
    {
        var users = await _userRepository.GetAllAsync();
        return users.Select(u => new UserProfileResponseDto(u.Id, u.Username, u.Email, u.CreatedAt, u.LastLoginAt)).ToList();
    }

    private async Task<AuthResponseDto> BuildAuthResponseAsync(User user)
    {
        var accessToken = _jwtService.GenerateAccessToken(user);
        var refreshToken = _jwtService.GenerateRefreshToken();

        var refreshTokenEntity = RefreshToken.Create(user.Id, refreshToken.Token, refreshToken.ExpiresAt);
        await _refreshTokenRepository.AddAsync(refreshTokenEntity);
        await _refreshTokenRepository.SaveChangesAsync();

        return new AuthResponseDto(
            AccessToken: accessToken.Token,
            RefreshToken: refreshToken.Token,
            TokenType: TokenType,
            AccessTokenExpiresAt: accessToken.ExpiresAt,
            RefreshTokenExpiresAt: refreshToken.ExpiresAt,
            UserId: user.Id,
            Username: user.Username
        );
    }
}
