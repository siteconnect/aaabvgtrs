import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
      queryInterface.addColumn("Plans", "useWhatsappOfficial", {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    })
    } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: (queryInterface: QueryInterface) => {

    return queryInterface.removeColumn("Plans", "useWhatsappOfficial");
 
  }
};
