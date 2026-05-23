import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { Toaster } from "react-hot-toast";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#14141d",
            color: "#fdba74",
            border: "1px solid #431407",
          },
        }}
      />
      <Component {...pageProps} />
    </>
  );
}
