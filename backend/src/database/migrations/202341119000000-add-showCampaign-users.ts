import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
      queryInterface.addColumn("Users", "showCampaign", {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "disabled"
    })
    } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: (queryInterface: QueryInterface) => {

    return queryInterface.removeColumn("Users", "showCampaign");
 
  }
};
