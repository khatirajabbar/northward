using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Northward.Auth.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    // One traveler to a name, whatever the capitals ("Oliver" and "oliver" are
    // the same name). Sign-up checks this itself (AuthService); the index makes
    // sure two sign-ups at the same moment can't both get it.
    //
    // If the database already holds two accounts with the same name (from
    // before names were one each), the index can't be made, and the service
    // would fail to start over it. So in that case it's left out, and sign-up's
    // own check still keeps every new name unique.
    public partial class OneTravelerToAName : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM "Users" GROUP BY lower("Username") HAVING count(*) > 1
                    ) THEN
                        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Users_Username_Lower" ON "Users" (lower("Username"));
                    END IF;
                END $$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_Users_Username_Lower";""");
        }
    }
}
