import type { Metadata } from "next";
import BatchChecker from "../components/BatchChecker";
import SiteFooter from "../components/SiteFooter";

export const metadata: Metadata = {
  title: "Check many links at once | PhishFinder",
  description: "Paste a message or a list, and check every link in it for phishing and malware.",
};

export default function BatchPage() {
  return (
    <BatchChecker>
      <SiteFooter />
    </BatchChecker>
  );
}
