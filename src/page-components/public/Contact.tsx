"use client";

import { motion } from "framer-motion";
import { Mail, Phone, MapPin, Clock, Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useCatalog } from "@/context/CatalogContext";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

const schema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().optional(),
  subject: z.string().min(1, "Please select a subject"),
  message: z.string().min(20, "Message must be at least 20 characters"),
});

type FormData = z.infer<typeof schema>;

export default function Contact() {
  const { sendMessage, settings, isReady } = useCatalog();
  const [receipt, setReceipt] = useState<string | null>(null);
  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", phone: "", subject: "", message: "" },
  });

  const subjectLabels: Record<string, string> = { general: "General Enquiry", vendor: "Vendor Support", customer: "Customer Support", technical: "Technical Issue", partnership: "Partnership", other: "Other" };
  const onSubmit = async (data: FormData) => {
    try {
      const ref = await sendMessage({ ...data, subject: subjectLabels[data.subject] ?? data.subject, phone: data.phone?.trim() || undefined });
      setReceipt(ref);
      form.reset();
    } catch (error) {
      form.setError("root", { message: error instanceof Error ? error.message : "Your message could not be saved. Please try again." });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="bg-primary/5 border-b border-border py-12 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-4xl font-extrabold mb-3">Contact Us</h1>
            <p className="text-muted-foreground">Have questions? We'd love to hear from you.</p>
          </motion.div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-12 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Contact info */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
          <h2 className="text-xl font-bold">Get in Touch</h2>
          {[
            { icon: MapPin, label: "Address", value: "123 Adeola Odeku Street, Victoria Island, Lagos, Nigeria" },
            { icon: Phone, label: "Phone", value: settings.contactPhone },
            { icon: Mail, label: "Email", value: settings.supportEmail },
            { icon: Clock, label: "Working Hours", value: "Monday – Friday: 9am – 6pm WAT" },
          ].map(item => (
            <div key={item.label} className="flex items-start gap-3">
              <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                <item.icon className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">{item.label}</p>
                <p className="text-sm font-medium">{item.value}</p>
              </div>
            </div>
          ))}

          <p className="text-xs text-muted-foreground border-t border-border pt-4">Messages are saved to the admin inbox in this demo. No email is sent automatically; keep your receipt reference for follow-up.</p>
        </motion.div>

        {/* Contact form */}
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="lg:col-span-2">
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-xl font-bold mb-6">Send a Message</h2>
            {receipt && (
              <div role="status" className="mb-5 flex gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4" data-testid="text-contact-receipt">
                <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Message received</p>
                  <p className="text-sm text-muted-foreground">Your reference is <span className="font-mono font-semibold text-foreground">{receipt}</span>. The support team will see it in the admin inbox.</p>
                </div>
              </div>
            )}
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl><Input data-testid="contact-name" placeholder="Chinedu Okafor" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl><Input data-testid="contact-email" type="email" placeholder="you@example.com" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone (optional)</FormLabel>
                      <FormControl><Input data-testid="contact-phone" placeholder="+234 800 000 0000" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="subject" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subject</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="contact-subject"><SelectValue placeholder="Select a subject" /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="general">General Enquiry</SelectItem>
                          <SelectItem value="vendor">Vendor Support</SelectItem>
                          <SelectItem value="customer">Customer Support</SelectItem>
                          <SelectItem value="technical">Technical Issue</SelectItem>
                          <SelectItem value="partnership">Partnership</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="message" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message</FormLabel>
                    <FormControl><Textarea data-testid="contact-message" placeholder="Tell us how we can help..." rows={5} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                {form.formState.errors.root && <p role="alert" className="text-sm text-destructive" data-testid="text-contact-error">{form.formState.errors.root.message}</p>}
                <Button data-testid="contact-submit" type="submit" className="w-full gap-2" size="lg" disabled={!isReady || form.formState.isSubmitting}>
                  <Send className="w-4 h-4" /> {form.formState.isSubmitting ? "Saving..." : "Send Message"}
                </Button>
              </form>
            </Form>
          </div>
        </motion.div>
      </div>

      <Footer />
    </div>
  );
}
