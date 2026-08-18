import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
      await queryInterface.addColumn("Campaigns", "messageTemplates", {
        type: DataTypes.TEXT,
        allowNull: true
      });
    } catch (err: any) {
      console.log("messageTemplates column may already exist:", err.message);
    }
  },

  down: async (queryInterface: QueryInterface) => {
    await queryInterface.removeColumn("Campaigns", "messageTemplates");
  }
};
