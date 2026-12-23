import type { Metadata } from "next";
import { AmbientBackdrop } from "@/components/ambient-backdrop";
import { Contact } from "@/components/contact";
import { ContactHero } from "@/components/contact-hero";
import { Footer } from "@/components/footer";
import { MotionLayer } from "@/components/motion-layer";
import { Navbar } from "@/components/navbar";

export const metadata: Metadata = {
  title: "Contact | Gera Anggara Putra",
  description: "Get in touch with Gera Anggara Putra, Go backend engineer.",
};

export default function ContactPage() {
  return (
    <>
      <AmbientBackdrop />
      <MotionLayer />
      <div className="relative" style={{ zIndex: 2 }}>
        <Navbar />
        <main id="main-content">
          <ContactHero />
          <Contact />
        </main>
        <Footer variant="contact" />
      </div>
    </>
  );
}
