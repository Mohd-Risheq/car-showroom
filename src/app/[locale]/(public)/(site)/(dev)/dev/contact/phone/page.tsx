import type { Metadata } from "next";
import { notFoundOnDeployments } from "@/lib/deployment";
import { ContactLab } from "../contact-lab";

// The car page's contact with no WhatsApp: Push to Start calls the phone (TC-25-5)

export const metadata: Metadata = { title: "Muftah dev: contact by phone" };

export default function PhoneContactDevPage() {
  notFoundOnDeployments();
  return <ContactLab numbers={{ whatsappE164: null, phoneE164: "+962700000002" }} />;
}
