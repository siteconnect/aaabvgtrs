import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
      await queryInterface.addColumn("CampaignShipping", "awaitingResponseSince", {
        type: DataTypes.DATE,
        allowNull: true
      });
    } catch (err: any) {
      console.log("awaitingResponseSince column may already exist:", err.message);
    }
    try {
      await queryInterface.addColumn("CampaignShipping", "followUpSentAt", {
        type: DataTypes.DATE,
        allowNull: true
      });
    } catch (err: any) {
      console.log("followUpSentAt column may already exist:", err.message);
    }
  },

  down: async (queryInterface: QueryInterface) => {
    await queryInterface.removeColumn("CampaignShipping", "awaitingResponseSince");
    await queryInterface.removeColumn("CampaignShipping", "followUpSentAt");
  }
};
