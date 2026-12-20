import { api } from "../api";

export const notificationApi = api.injectEndpoints({
  endpoints: (builder) => ({
    unreadNotifications: builder.query({
      query: () => "/notifications/unread-count",
      providesTags: ["Notification"],
      keepUnusedDataFor: 0,
    }),
    notificationHistory: builder.query({
      // userId isolates cache entries. The server derives ownership from the session.
      query: ({ page, filter, limit }) => ({
        url: "/notifications", params: { view: "centre", page, filter, limit },
      }),
      providesTags: ["Notification"],
      keepUnusedDataFor: 0,
    }),
    markAllNotifications: builder.mutation({
      query: () => ({ url: "/notifications/read-all", method: "PUT" }),
      invalidatesTags: ["Notification"],
    }),
    getNotifications: builder.query({
      
      query: () => "/notifications",
      providesTags: ["Notification", "Notifications"],
    }),


    savePushToken: builder.mutation({
        query: (token) => ({
          url: "/notifications/save-token",
          method: "POST",
          body: { token },
        }),
        invalidatesTags: ["Notification", "Notifications"]
      }),

    markRead: builder.mutation({
      query: (id) => ({
        url: `/notifications/${id}/read`,
        method: "PUT",
      }),

      // ⚡ Optimistic UI
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          api.util.updateQueryData("getNotifications", undefined, (draft) => {
            const notif = draft.find((n) => n._id === id);
            if (notif) notif.isRead = true;
          }),
        );

        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },

      invalidatesTags: ["Notification", "Notifications"],
    }),
  }),
});

export const {
  useUnreadNotificationsQuery, useNotificationHistoryQuery, useMarkAllNotificationsMutation,
  useGetNotificationsQuery,
  useMarkReadMutation,
  useSavePushTokenMutation,
} = notificationApi;
