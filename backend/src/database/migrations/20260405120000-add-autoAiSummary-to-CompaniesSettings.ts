import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
      const tableDesc: any = await queryInterface.describeTable("CompaniesSettings");
      if (!tableDesc.autoAiSummary) {
        await queryInterface.addColumn("CompaniesSettings", "autoAiSummary", {
          type: DataTypes.BOOLEAN,
          defaultValue: true,
        });
      }
    } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: async (queryInterface: QueryInterface) => {
    try {
      await queryInterface.removeColumn("CompaniesSettings", "autoAiSummary");
    } catch (err: any) {
      console.log("Migration rollback error:", err.message);
    }
  },
};
