"use client";

import { useSignOut } from "@/hooks/useSignOut";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState, useMemo, useSyncExternalStore } from "react";
import { Heart, HeartIcon } from "lucide-react";
import { Bell } from "lucide-react";
import {
  useGetNotificationsQuery,
  useMarkReadMutation,
} from "@/store/services/notificationApi";
import { useGetSavedPropertiesQuery } from "@/store/services/savedApi";
import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";
// import { io } from "socket.io-client";
import { notificationApi } from "@/store/services/notificationApi";

function subscribeScreenSize(notify) {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
}
const getMobileSnapshot = () => window.innerWidth < 640;
const getServerMobileSnapshot = () => false;

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();

  const { user, isLoading } = useAuth();
  const { signOut, signingOut } = useSignOut();

  const { data: notifications, refetch } = useGetNotificationsQuery(undefined, {
    skip: !user,
    pollingInterval: 60000,
    refetchOnMountOrArgChange: true,
  });

  const [markRead] = useMarkReadMutation();

  const [openDrawer, setOpenDrawer] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // ✅ reset when pathname changes
  const currentPath = pathname;

  const unreadCount = notifications?.filter((n) => !n.isRead).length || 0;

  const isMobile = useSyncExternalStore(subscribeScreenSize, getMobileSnapshot, getServerMobileSnapshot);

  const handleNavigate = (path) => {
    setOpenDrawer(false);
    setShowNotifications(false);
    router.push(path);
  };

  // useEffect(() => {
  //   if (!user) return;

  //   const socket = io("https://www.nestme.in", {
  //     withCredentials: true,
  //     transports: ["websocket"],
  //   });

  //   socket.emit("join", user._id);

  //   socket.on("notification", (notification) => {
  //     dispatch(
  //       notificationApi.util.updateQueryData(
  //         "getNotifications",
  //         undefined,
  //         (draft) => {
  //           draft.unshift(notification);
  //         },
  //       ),
  //     );
  //   });

  //   return () => socket.disconnect();
  // }, [user, refetch]);

  useEffect(() => {
    if (!user) return;

    // 🔥 SEND USER DATA TO MOBILE APP
    if (typeof window !== "undefined" && window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(
        JSON.stringify({
          type: "USER_DATA",
          userId: user._id,
        }),
      );
    }
  }, [user]);

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);

    for (const n of unread) {
      await markRead(n._id);
    }
  };

  // useEffect(() => {
  //   setOpenDrawer(false);
  //   setShowNotifications(false);
  // }, [pathname]);

  const handleLogout = () => signOut();

  /* ================= GROUP NOTIFICATIONS ================= */

  const groupedNotifications = useMemo(() => {
    if (!notifications) return {};

    const groups = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };

    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    notifications.forEach((n) => {
      const created = new Date(n.createdAt);

      if (created.toDateString() === today.toDateString()) groups.Today.push(n);
      else if (created.toDateString() === yesterday.toDateString())
        groups.Yesterday.push(n);
      else groups.Earlier.push(n);
    });

    return groups;
  }, [notifications]);

  const getIcon = (type) => {
    switch (type) {
      case "property-approved":
        return "check_circle";
      case "property-rejected":
        return "cancel";
      case "lead-received":
        return "mail";
      case "property-created":
        return "hourglass_top";
      default:
        return "notifications";
    }
  };

  return (
    <>
      {/* ================= HEADER ================= */}
      <header
        className="
  fixed top-0 left-0 w-full z-50
  nm-brand-header
  px-2 sm:px-4 py-2
  flex justify-between items-center
  border-b border-white/10
  backdrop-blur-xl mobile-safe-top
"
        // style={{
        //   paddingTop: "max(env(safe-area-inset-top), 12px)",
        // }}
      >
        {!user && (
          <div>
            <Image
              src={"/splashlogo.png"}
              alt="logo"
              width={50}
              height={50}
              className="block h-11 w-11 shrink-0 object-cover md:h-[50px] md:w-[50px] md:pt-2"
            />
          </div>
        )}
        {user && (
          <div
            className="flex min-w-0 items-center gap-2 cursor-pointer"
            onClick={() => {
              if (!isMobile && user) {
                setOpenDrawer(true);
              }
            }}
          >
            {/* <div className="h-10 w-10 rounded-full bg-teal-100 flex items-center justify-center">
            <span className="font-bold text-teal-600 text-lg">
              {user?.name?.[0] || "G"}
            </span>
          </div> */}
            <div
              className="flex items-center gap-1 cursor-pointer"
              // onClick={() => {
              //   handleNavigate("/");
              // }}
            >
              <Image
                src={"/splashlogo.png"}
                alt="logo"
                width={50}
                height={50}
                className="block h-11 w-11 shrink-0 object-cover md:h-[50px] md:w-[50px]"
              />
            </div>

            <div className="min-w-0 border-l-4 border-nestme-gold pl-2">
              <p className="text-xs text-gray-300 tracking-[2px]">Welcome</p>
              <h1 className="truncate text-md font-semibold text-gray-200 capitalize md:overflow-visible md:text-clip md:whitespace-normal">
                {user?.name || "Guest"}
              </h1>
            </div>
          </div>
        )}
        {/* LEFT PROFILE */}

        {/* RIGHT SIDE */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <button type="button" onClick={()=>handleNavigate("/rental-finder")} aria-label="AI Rental Income Finder" title="AI Rental Income Finder" className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1 rounded-xl border border-[#e9b76a66] bg-white/10 px-2 text-[#f5d18e] text-xs font-bold hover:bg-white/20 sm:px-3 sm:gap-2">
            <span aria-hidden="true" className="material-symbols-outlined !text-xl">auto_awesome</span>
            <span className="hidden sm:inline">AI Rental Finder</span><span className="sm:hidden">AI</span>
          </button>
          {user && (
            <>
              <FavoriteButton />
              <button
                onClick={() => { setShowNotifications(true); refetch(); }}
                className="relative p-2 rounded-full text-gray-200 hover:bg-white/15 transition cursor-pointer"
              >
                <Bell />

                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs px-1.5 rounded-full animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>
            </>
          )}

          {!user && !isLoading && (
            <button
              onClick={() => handleNavigate("/login")}
              className="text-sm font-semibold cursor-pointer bg-teal-600 hover:bg-teal-700 nm-brand-action text-white px-3 py-2 rounded-lg duration-400 md:px-4"
            >
              Login
            </button>
          )}
        </div>
      </header>

      {/* ================= DRAWER OVERLAY ================= */}
      {!isMobile && openDrawer && (
        <div
          onClick={() => setOpenDrawer(false)}
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
        />
      )}

      {/* ================= LEFT SLIDING DRAWER ================= */}
      <aside
        className={`fixed top-0 left-0 h-full w-50 bg-white z-50 shadow-2xl transform transition-transform duration-300 ease-in-out flex flex-col
          ${openDrawer ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* USER INFO */}
        <div className="p-3 shadow-sm flex items-center gap-4">
          <div className="h-10 w-10 rounded-full bg-teal-100 flex items-center justify-center">
            <span className="font-bold text-teal-600 text-lg">
              {user?.name?.[0]}
            </span>
          </div>
          <div>
            <p className="font-semibold capitalize">{user?.name}</p>
            <p className="text-xs text-gray-400 capitalize">{user?.role}</p>
          </div>
        </div>

        {/* NAVIGATION */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          <DrawerItem
            label="My Profile"
            onClick={() => handleNavigate("/me")}
          />

          {user && <><DrawerItem label="Site visits" onClick={()=>handleNavigate("/site-visits")}/><DrawerItem label="Saved searches" onClick={()=>handleNavigate("/saved-searches")}/><DrawerItem label="Shortlists" onClick={()=>handleNavigate("/shortlists")}/></>}
          {user?.role === "user" && (
            <>
              <DrawerItem
                label="Add Property"
                onClick={() => handleNavigate("/add-property")}
              />
              <DrawerItem
                label="My Properties"
                onClick={() => handleNavigate("/my-properties")}
              />
              <DrawerItem
                label="My Leads"
                onClick={() => handleNavigate("/my-leads")}
              />
              {/* <DrawerItem
                label="My Enquiries"
                onClick={() => handleNavigate("/my-enquiries")}
              /> */}
              {/* <DrawerItem
                label="Become Agent"
                onClick={() => handleNavigate("/subscribe")}
              /> */}
            </>
          )}

          {user?.role === "agent" && (
            <>
              <DrawerItem
                label="Dashboard"
                onClick={() =>
                  handleNavigate(`/agents/${user.agentProfileId}/dashboard`)
                }
              />
              <DrawerItem
                label="My Listings"
                onClick={() =>
                  handleNavigate(`/agents/${user.agentProfileId}/properties`)
                }
              />
              <DrawerItem
                label="Leads"
                onClick={() =>
                  handleNavigate(`/agents/${user.agentProfileId}/leads`)
                }
              />
              <DrawerItem
                label="Add Property"
                onClick={() => handleNavigate("/add-property")}
              />
            </>
          )}

          {user?.role === "admin" && (
            <>
              <DrawerItem
                label="Dashboard"
                onClick={() => handleNavigate("/admin/dashboard")}
              />
              {/* {/* <DrawerItem
                label="Users"
                onClick={() => handleNavigate("/admin/users")}
              /> */}
              <DrawerItem
                label="My Properties"
                onClick={() => handleNavigate("/my-properties")}
              />
              {/* <DrawerItem
                label="Agents"
                onClick={() => handleNavigate("/admin/agents")}
              />  */}
            </>
          )}
        </nav>

        {/* LOGOUT */}
        <div className="p-4 shadow-sm">
          <button
            onClick={handleLogout}
            disabled={signingOut}
            className="w-full bg-red-50 text-red-600 font-semibold py-2 rounded-lg hover:bg-red-100 transition"
          >
            {signingOut ? "Signing out…" : "Log out"}
          </button>
        </div>
      </aside>

      {/* ================= NOTIFICATION OVERLAY ================= */}
      {showNotifications && (
        <div
          onClick={() => setShowNotifications(false)}
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40"
        />
      )}

      {/* ================= RIGHT NOTIFICATION PANEL ================= */}
      <div
        className={`fixed top-0 right-0 h-full w-full mobile-safe-top sm:w-[420px] bg-white z-50 shadow-2xl transform transition-transform duration-300 ease-in-out flex flex-col
    ${showNotifications ? "translate-x-0" : "translate-x-full"}`}
      >
        {/* Header */}
        <div className="flex justify-between items-center px-3 py-4 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-900">Notifications</h2>
          <div className="flex items-center gap-4">
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs text-gray-500 hover:text-gray-700 transition cursor-pointer"
              >
                Mark all read
              </button>
            )}

            <button
              onClick={() => setShowNotifications(false)}
              className="p-2 rounded-full hover:bg-gray-100 transition"
            >
              <span className="material-symbols-outlined text-gray-600">
                close
              </span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {Object.entries(groupedNotifications).map(
            ([group, items]) =>
              items.length > 0 && (
                <div key={group} className="mb-6">
                  {/* Group Title */}
                  <p className="px-2 mb-2 mt-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    {group}
                  </p>

                  {/* Notifications */}
                  <div className="space-y-2">
                    {items.map((n) => (
                      <div
                        key={n._id}
                        onClick={async () => {
                          await markRead(n._id);
                          setShowNotifications(false);
                          handleNavigate(n.link);
                        }}
                        className={`flex gap-3 p-4 rounded-xl cursor-pointer transition-all
                    ${
                      !n.isRead
                        ? "bg-teal-50 hover:bg-teal-100"
                        : "bg-gray-100 hover:bg-gray-200"
                    }`}
                      >
                        {/* Icon */}
                        <span className="material-symbols-outlined text-teal-500 mt-1 pt-2">
                          {getIcon(n.type)}
                        </span>

                        {/* Content */}
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-gray-900">
                            {n.title}
                          </p>

                          <p className="text-xs text-gray-600 mt-1">
                            {n.message}
                          </p>

                          <p className="text-[11px] text-gray-400 mt-2 flex justify-end">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </div>

                        {/* Unread Dot */}
                        {!n.isRead && (
                          <span className="h-2 w-2 bg-red-600 rounded-full mt-5" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ),
          )}

          {/* Empty State */}
          {Object.values(groupedNotifications).every(
            (items) => items.length === 0,
          ) && (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <span className="material-symbols-outlined text-4xl mb-2">
                notifications_off
              </span>
              <p className="text-sm">No notifications yet</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ================= SMALL COMPONENT ================= */

function DrawerItem({ label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left px-4 py-3 rounded-lg text-sm font-medium bg-gray-200 hover:bg-gray-400 transition"
    >
      {label}
    </button>
  );
}

function FavoriteButton() {
  const router = useRouter();
  const { data } = useGetSavedPropertiesQuery();

  const count = data?.saved?.length || 0;

  return (
    <button
      onClick={() => router.push("/saved")}
      className="relative p-2 rounded-full text-gray-200 hover:bg-white/15 transition cursor-pointer"
    >
      <Heart />

      {count > 0 && (
        <span className="absolute -top-1 -right-1 bg-teal-500 text-white text-xs px-1.5 rounded-full">
          {count}
        </span>
      )}
    </button>
  );
}
