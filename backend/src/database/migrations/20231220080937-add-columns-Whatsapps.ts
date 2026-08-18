import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {
      queryInterface.addColumn("Whatsapps", "collectiveVacationEnd", {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: null
    }),
      queryInterface.addColumn("Whatsapps", "collectiveVacationMessage", {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: ""
    }),
      queryInterface.addColumn("Whatsapps", "collectiveVacationStart", {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: null
    })
    } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: (queryInterface: QueryInterface) => {

    return queryInterface.removeColumn("Whatsapps", "collectiveVacationEnd"),
    queryInterface.removeColumn("Whatsapps", "collectiveVacationMessage"),
    queryInterface.removeColumn("Whatsapps", "collectiveVacationStart")
  
  }
};
