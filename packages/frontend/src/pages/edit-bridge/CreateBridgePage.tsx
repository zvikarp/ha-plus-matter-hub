import { useLocalizer } from "@ha-plus/ui/react";
import type { BridgeConfig } from "@ha-plus-matter-hub/common";
import Alert from "@mui/material/Alert";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { BridgeConfigEditor } from "../../components/bridge/BridgeConfigEditor.tsx";
import { PageLoading, PageMessage } from "../../components/misc/PageState.tsx";
import { useNotifications } from "../../components/notifications/use-notifications.ts";
import {
  useBridges,
  useCreateBridge,
  useUsedPorts,
} from "../../hooks/data/bridges.ts";
import { navigation } from "../../routes.tsx";
import messages from "../../translations/en.json";
import { BridgeDetailsPage } from "../bridge-details/BridgeDetailsPage.tsx";
import { BridgeEditorDialog } from "./BridgeEditorDialog.tsx";

const defaultConfig: Omit<BridgeConfig, "port"> = {
  name: "",
  featureFlags: {},
  filter: {
    include: [],
    exclude: [],
  },
};

function nextFreePort(usedPorts: Record<number, string>) {
  let port = 5540;
  while (usedPorts[port]) {
    port++;
  }
  return port;
}

export const CreateBridgePage = () => {
  const t = useLocalizer(messages);

  const notifications = useNotifications();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const { state } = useLocation();
  const bridges = useBridges();
  const previous = bridges.content?.find(
    (bridge) => bridge.id === state?.bridgeId,
  );
  const showReuseBridgeHint = !!bridges.content?.length;
  const usedPorts = useUsedPorts();
  const bridgeConfig: BridgeConfig | undefined = useMemo(() => {
    if (usedPorts) {
      return { ...defaultConfig, port: nextFreePort(usedPorts) };
    }
    return undefined;
  }, [usedPorts]);

  const createBridge = useCreateBridge();

  const cancelAction = () => {
    navigate(previous ? navigation.bridge(previous.id) : navigation.bridges, {
      replace: true,
    });
  };

  const saveAction = async (config: BridgeConfig) => {
    setSaving(true);
    try {
      const created = await createBridge({ ...config });
      notifications.show({ message: t("bridge_saved"), severity: "success" });
      navigate(navigation.bridge(created.id), { replace: true });
    } catch (error) {
      notifications.show({
        message: (error as Error).message,
        severity: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (bridges.error) {
    return (
      <BridgeEditorDialog title={t("create_bridge")} onClose={cancelAction}>
        <PageMessage
          kind="error"
          title={t("could_not_prepare_a_new_bridge")}
          message={
            bridges.error.message ?? t("the_bridge_service_did_not_respond")
          }
        />
      </BridgeEditorDialog>
    );
  }

  if (!bridgeConfig || !usedPorts) {
    return (
      <BridgeEditorDialog title={t("create_bridge")} onClose={cancelAction}>
        <PageLoading label={t("preparing_bridge_configuration")} />
      </BridgeEditorDialog>
    );
  }

  return (
    <>
      {previous && <BridgeDetailsPage id={previous.id} />}
      <BridgeEditorDialog
        title={t("create_bridge")}
        onClose={saving ? undefined : cancelAction}
      >
        {showReuseBridgeHint && (
          <Alert severity="info" variant="outlined">
            <Typography>
              {t(
                "did_you_know_that_you_can_connect_the_same_bridge_with_multiple_assistants",
              )}{" "}
              <Link href={navigation.faq.multiFabric} target="_blank">
                {t("learn_more")}
              </Link>
            </Typography>
          </Alert>
        )}

        <BridgeConfigEditor
          bridge={bridgeConfig}
          usedPorts={usedPorts}
          onSave={saveAction}
          onCancel={cancelAction}
        />
      </BridgeEditorDialog>
    </>
  );
};
