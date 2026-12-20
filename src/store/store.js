"use client";

import { configureStore } from "@reduxjs/toolkit";
import { api } from "./api.js";

export const makeStore = () => configureStore({
  reducer: {
    [api.reducerPath]: api.reducer,
    
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(api.middleware),
});
