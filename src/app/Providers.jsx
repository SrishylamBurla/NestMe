"use client";

import { useState } from "react";
import { Provider } from "react-redux";
import { makeStore } from "@/store/store";
import { NestMeReduxContext } from "@/store/context";
import { Toaster } from "react-hot-toast";
import AuthProvider from "@/components/AuthProvider";
import BottomNav from "@/components/BottomNav";
import { SocketProvider } from "@/context/SocketProvider";

export function Providers({ children }) {
  // Each server render gets its own store; the mounted client keeps it across routes.
  const [store] = useState(makeStore);

  return (
        <Provider context={NestMeReduxContext} store={store}>
          <SocketProvider>
            <AuthProvider>
              {children}
              <BottomNav />
            </AuthProvider>

            <Toaster
              position="top-right"
              reverseOrder={false}
              gutter={8}
              toastOptions={{
                duration: 4000,
                style: {
                  borderRadius: "16px",
                  padding: "14px 18px",
                  fontWeight: "500",
                },
                success: {
                  iconTheme: {
                    primary: "#16a34a",
                    secondary: "#fff",
                  },
                },
                error: {
                  iconTheme: {
                    primary: "#dc2626",
                    secondary: "#fff",
                  },
                },
              }}
            />
          </SocketProvider>
        </Provider>
  );
}
