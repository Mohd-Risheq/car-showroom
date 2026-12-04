import type { Metadata } from "next";
import { notFoundOnDeployments } from "@/lib/deployment";
import { ContactLab } from "../contact-lab";

// The car page's contact with no number at all: Push to Start leads to the Visit page (TC-25-5)

export const metadata: Metadata = { title: "Muftah dev: contact with no number" };

export default function NoNumberContactDevPage() {
  notFoundOnDeployments();
  return <ContactLab numbers={{ whatsappE164: null, phoneE164: null }} />;
}
