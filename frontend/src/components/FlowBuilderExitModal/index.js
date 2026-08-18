import React, { useEffect, useState } from "react";
import Button from "@material-ui/core/Button";
import TextField from "@material-ui/core/TextField";
import Dialog from "@material-ui/core/Dialog";
import DialogActions from "@material-ui/core/DialogActions";
import DialogContent from "@material-ui/core/DialogContent";
import DialogTitle from "@material-ui/core/DialogTitle";
import Typography from "@material-ui/core/Typography";
import { i18n } from "../../translate/i18n";

const FlowBuilderExitModal = ({ open, onSave, data, onUpdate, close }) => {
  const [farewellMessage, setFarewellMessage] = useState(
    i18n.t("flowBuilderConfigPage.exitDefaultFarewell")
  );

  useEffect(() => {
    if (open === "edit" && data?.data) {
      setFarewellMessage(
        data.data.farewellMessage ?? i18n.t("flowBuilderConfigPage.exitDefaultFarewell")
      );
    } else if (open === "create") {
      setFarewellMessage(i18n.t("flowBuilderConfigPage.exitDefaultFarewell"));
    }
  }, [open, data]);

  const handleClose = () => close(null);

  const handleSave = () => {
    const payload = { farewellMessage: farewellMessage || "" };
    if (open === "edit") {
      onUpdate({ ...data, data: payload });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={open === "create" || open === "edit"} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>{i18n.t("flowBuilderConfigPage.exitModalTitle")}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" style={{ marginBottom: 12, color: "#666" }}>
          {i18n.t("flowBuilderConfigPage.exitModalBody")}
        </Typography>
        <TextField
          fullWidth
          multiline
          rows={3}
          label={i18n.t("flowBuilderConfigPage.exitModalFarewellLabel")}
          value={farewellMessage}
          onChange={(e) => setFarewellMessage(e.target.value)}
          variant="outlined"
          size="small"
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>{i18n.t("flowBuilderConfigPage.cancel")}</Button>
        <Button onClick={handleSave} color="primary" variant="contained">
          {i18n.t("flowBuilderConfigPage.save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default FlowBuilderExitModal;
