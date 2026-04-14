import { Topbar } from "@/components/layout/topbar";
import { NotificationsWrapper } from "@/components/notifications/notifications-wrapper";

export default function NotificationsPage() {
  return (
    <>
      <Topbar title="Notifications" />
      <div className="flex-1 p-6">
        <NotificationsWrapper />
      </div>
    </>
  );
}
