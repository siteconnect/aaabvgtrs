import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
      await queryInterface.addColumn("CampaignShipping", "mediaPath", {
        type: DataTypes.STRING,
        allowNull: true
      });
    } catch (err: any) {
      console.log("mediaPath column may already exist:", err.message);
    }
    try {
      await queryInterface.addColumn("CampaignShipping", "mediaName", {
        type: DataTypes.STRING,
        allowNull: true
      });
    } catch (err: any) {
      console.log("mediaName column may already exist:", err.message);
    }
  },

  down: async (queryInterface: QueryInterface) => {
    await queryInterface.removeColumn("CampaignShipping", "mediaPath");
    await queryInterface.removeColumn("CampaignShipping", "mediaName");
  }
};
