import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface : QueryInterface, Sequelize) => {
    try {
    await queryInterface.addColumn("Tickets", "flowStopped", {
      type: DataTypes.STRING,
      allowNull: true,
    });
      } catch (err) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: async (queryInterface : QueryInterface) => {
    await queryInterface.removeColumn("Tickets", "flowStopped");
  }
};
