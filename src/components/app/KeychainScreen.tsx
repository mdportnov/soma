import logo from "@/assets/logo.svg";
import { useI18n } from "@/lib/i18n";

export function KeychainScreen({ attachments }: { attachments: boolean }) {
  const { t } = useI18n();
  const mac = /mac/i.test(navigator.platform);
  return (
    <main className="keychain-wait flex h-screen flex-col items-center justify-between px-8 py-[clamp(20px,5vh,64px)] text-center">
      <div role="status" className="max-w-2xl">
        <div className="flex items-center justify-center gap-2 text-sm font-semibold">
          <img src={logo} alt="" className="size-6" /> Soma
        </div>
        <h1 className="mt-3 text-xl font-semibold tracking-tight">
          {t(attachments ? "keyAccess.attachments" : "keyAccess.title")}
        </h1>
        <p className="mt-1 text-sm leading-5 text-muted-foreground">
          {t(mac ? "keyAccess.mac" : "keyAccess.other")}
        </p>
      </div>
      {mac && (
        <div className="text-sm leading-6 text-muted-foreground">
          <p>{t("keyAccess.password")}</p>
          <p className="mt-1 flex flex-wrap justify-center gap-x-6 text-xs">
            <span>
              <strong className="font-medium text-foreground">Allow</strong> {t("keyAccess.once")}
            </span>
            <span>
              <strong className="font-medium text-foreground">Always Allow</strong>{" "}
              {t("keyAccess.always")}
            </span>
          </p>
        </div>
      )}
    </main>
  );
}
