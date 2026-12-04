import type { Metadata } from "next";
import { notFoundOnDeployments } from "@/lib/deployment";
import { ContactLab } from "./contact-lab";

// The car page's contact with both numbers: Push to Start opens WhatsApp, beside Call (TC-25-1)

export const metadata: Metadata = { title: "Muftah dev: contact" };

export default function ContactDevPage() {
  notFoundOnDeployments();
  return <ContactLab numbers={{ whatsappE164: "+962700000001", phoneE164: "+962700000002" }} />;
}
