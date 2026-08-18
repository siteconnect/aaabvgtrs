import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
      await queryInterface.addColumn("Users", "timezone", {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: "America/Sao_Paulo"
      });
    } catch (err: any) {
      console.log("addColumn Users.timezone skipped:", err.message);
    }
  },

  down: async (queryInterface: QueryInterface) => {
    try {
      await queryInterface.removeColumn("Users", "timezone");
    } catch (err: any) {
      console.log("removeColumn Users.timezone skipped:", err.message);
    }
  }
};
