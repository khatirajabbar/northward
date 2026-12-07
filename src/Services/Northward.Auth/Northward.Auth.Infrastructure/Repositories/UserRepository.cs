using Microsoft.EntityFrameworkCore;
using Northward.Auth.Application.Interfaces;
using Northward.Auth.Domain.Entities;
using Northward.Auth.Infrastructure.Persistence;

namespace Northward.Auth.Infrastructure.Repositories;

public class UserRepository : IUserRepository
{
    private readonly AuthDbContext _context;

    public UserRepository(AuthDbContext context)
    {
        _context = context;
    }

    public async Task<User?> GetByEmailAsync(string email) =>
        await _context.Users.FirstOrDefaultAsync(u => u.Email == email.ToLowerInvariant());

    public async Task<User?> GetByIdAsync(Guid id) =>
        await _context.Users.FindAsync(id);

    public async Task<bool> ExistsAsync(string email) =>
        await _context.Users.AnyAsync(u => u.Email == email.ToLowerInvariant());

    // names are one each, whatever the capitals: "Oliver" is taken by "oliver" too
    public async Task<bool> NameTakenAsync(string username) =>
        await _context.Users.AnyAsync(u => u.Username.ToLower() == username.ToLower());

    // everyone, newest first (the admin page)
    public async Task<List<User>> GetAllAsync() =>
        await _context.Users.AsNoTracking().OrderByDescending(u => u.CreatedAt).ToListAsync();

    public async Task AddAsync(User user) =>
        await _context.Users.AddAsync(user);

    public void Update(User user) =>
        _context.Users.Update(user);

    // (the user's refresh tokens are removed with them: see AuthDbContext)
    public void Remove(User user) =>
        _context.Users.Remove(user);

    public async Task SaveChangesAsync() =>
        await _context.SaveChangesAsync();
}