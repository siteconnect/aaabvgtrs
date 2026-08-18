import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
    await queryInterface.changeColumn("QuickMessageComponents", "example", {
      type: DataTypes.STRING(2048),
      allowNull: true
    });
      } catch (err) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: async (queryInterface: QueryInterface) => {
    await queryInterface.changeColumn("QuickMessageComponents", "example", {
      type: DataTypes.STRING(255),
      allowNull: true
    });
  }
};
