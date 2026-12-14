using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BookStore.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PriceInCentsWithCheckConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Hand-written: prices become whole cents before the table is rebuilt with an INTEGER column.
            // ROUND turns a stored double such as 1998.9999999999998 into exactly 1999.
            migrationBuilder.Sql("UPDATE \"Books\" SET \"Price\" = ROUND(\"Price\" * 100);");

            migrationBuilder.AlterColumn<long>(
                name: "Price",
                table: "Books",
                type: "INTEGER",
                nullable: false,
                oldClrType: typeof(double),
                oldType: "REAL");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Books_Price",
                table: "Books",
                sql: "\"Price\" > 0 AND \"Price\" <= 1000000");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Books_Stock",
                table: "Books",
                sql: "\"Stock\" >= 0 AND \"Stock\" <= 100000");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Books_Price",
                table: "Books");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Books_Stock",
                table: "Books");

            migrationBuilder.AlterColumn<double>(
                name: "Price",
                table: "Books",
                type: "REAL",
                nullable: false,
                oldClrType: typeof(long),
                oldType: "INTEGER");

            // Hand-written: back from whole cents to the REAL price the previous model reads.
            migrationBuilder.Sql("UPDATE \"Books\" SET \"Price\" = \"Price\" / 100.0;");
        }
    }
}
