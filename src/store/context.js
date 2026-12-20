"use client";

import { createContext } from "react";
import { createDispatchHook, createSelectorHook, createStoreHook } from "react-redux";

// Explicit context shared by the provider, RTK Query and standalone hooks.
export const NestMeReduxContext = createContext(null);
export const useDispatch = createDispatchHook(NestMeReduxContext);
export const useSelector = createSelectorHook(NestMeReduxContext);
export const useStore = createStoreHook(NestMeReduxContext);
