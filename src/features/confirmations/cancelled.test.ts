import { describe, expect, it } from "vitest";
import { saysCancelled } from "./cancelled";

// Made-up emails, in the ways real ones say it.
describe("saysCancelled", () => {
  it.each([
    "Reservation canceled\nDear Priya\nThe Copper Kettle",
    "| Reservation Canceled |\nCancellation Fee",
    "Status: Cancelled",
    "Your reservation at The Copper Kettle has been cancelled.",
    "Hello Priya, your table at the Copper Kettle has been canceled. Here is what you had:",
    "Your booking is now cancelled. If you have questions, call us.",
    "We've cancelled your stay at Birch Hollow Lodge.",
    "You have successfully canceled your table for 2.",
    "Subject: Cancellation of your stay at Birch Hollow Lodge",
    "Subject: Cancelled: dinner on Saturday, January 2",
    "Cancellation number: 88123401",
    "<table><tr><td><b>Booking cancelled</b></td></tr></table>",
  ])("believes: %s", (text) => {
    expect(saysCancelled(text)).toBe(true);
  });

  it.each([
    "Your reservation is confirmed",
    "Free cancellation until December 30",
    "Cancellation policy\nA booking cancelled within 24 hours is charged in full.",
    "If your reservation is cancelled late, a fee applies.",
    // The same, wrapped by a mail app in the middle of the sentence.
    "If nobody has arrived fifteen minutes after the time,\nyour reservation is cancelled.",
    "This reservation can be canceled without any charges until January 1.",
    "Your booking has not been cancelled.",
    "Once your booking has been cancelled, the refund takes five days.",
    "Cancelled reservations are not refunded.",
    "cancel reservation\n|\nmanage reservation",
    "Tickets are refunded only when the show is cancelled.",
    "Keep your cancellation number if you cancel.",
  ])("does not take for one: %s", (text) => {
    expect(saysCancelled(text)).toBe(false);
  });
});
