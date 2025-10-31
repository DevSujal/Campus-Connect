// app/providers.jsx
"use client";

import { Provider } from "react-redux";
import { store } from "./store/store";
import { Navigation } from "./Components/Navigation";

export default function Providers({ children }) {
  return (
    <Provider store={store}>
      <Navigation />
      {children}
    </Provider>
  );
}
