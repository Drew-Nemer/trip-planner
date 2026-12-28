import { describe, expect, it } from "vitest";
import { markedBookings } from "./marked";

// Every booking here is made up, in the forms Google's and schema.org's
// guides ask senders to write them in.
const ld = (data: unknown) =>
  `<html><head><script type="application/ld+json">${JSON.stringify(data)}</script></head><body><p>See you soon</p></body></html>`;

const TABLE = {
  "@context": "http://schema.org",
  "@type": "FoodEstablishmentReservation",
  reservationNumber: "50318",
  reservationStatus: "http://schema.org/ReservationConfirmed",
  underName: { "@type": "Person", name: "Priya Example" },
  reservationFor: {
    "@type": "FoodEstablishment",
    name: "1799 Copper Kettle",
    address: {
      "@type": "PostalAddress",
      streetAddress: "18 Maple Street ",
      addressLocality: "Stowe",
      addressRegion: "VT",
      postalCode: "05672",
      addressCountry: "United States",
    },
  },
  startTime: "2027-01-02T19:30:00-05:00",
  partySize: "2",
  modifyReservationUrl: "https://tables.example/book/view?rid=7&c=50318",
  cancelReservationUrl: "https://tables.example/book/cancel?rid=7&c=50318",
};

describe("markedBookings", () => {
  it("reads a table, with the time on the restaurant's own clock", () => {
    const found = markedBookings(ld(TABLE));
    expect(found?.cancelled).toEqual([]);
    expect(found?.plans).toHaveLength(1);
    expect(found?.plans[0]).toMatchObject({
      title: "Dinner at 1799 Copper Kettle",
      category: "food",
      day: "2027-01-02",
      start_time: "19:30",
      location: "18 Maple Street, Stowe, VT 05672",
      confirmation: "50318",
      url: "https://tables.example/book/view?rid=7&c=50318",
      notes: "Table for 2",
    });
  });

  it("reads a booking written into the page's own tags", () => {
    const found = markedBookings(`<html><body>
      <div itemscope itemtype=http://schema.org/FoodEstablishmentReservation>
        <meta itemprop=reservationNumber content=AB12-CD34>
        <link itemprop=reservationStatus href=http://schema.org/ReservationConfirmed>
        <div itemprop=underName itemscope itemtype=http://schema.org/Person>
          <meta itemprop=name content="Priya Example">
        </div>
        <meta itemprop=partySize content=4>
        <meta itemprop=startTime content=2027-01-02T12:15:00-05:00>
        <div itemprop=reservationFor itemscope itemtype=http://schema.org/FoodEstablishment>
          <span itemprop="name">Kettle &amp; Crumb</span>
          <meta itemprop=telephone content="+1 802-555-0142">
          <div itemprop=address itemscope itemtype=http://schema.org/PostalAddress>
            <meta itemprop=streetAddress content="9 Depot Street">
            <meta itemprop=addressLocality content=Waterbury>
            <meta itemprop=addressRegion content=VT>
          </div>
        </div>
      </div><p>Thanks</p></body></html>`);
    expect(found?.plans).toHaveLength(1);
    expect(found?.plans[0]).toMatchObject({
      title: "Lunch at Kettle & Crumb",
      day: "2027-01-02",
      start_time: "12:15",
      location: "9 Depot Street, Waterbury, VT",
      confirmation: "AB12-CD34",
      phone: "+1 802-555-0142",
      notes: "Table for 4",
    });
  });

  it("reads each flight of a trip", () => {
    const flight = (over: object) => ({
      "@type": "FlightReservation",
      reservationNumber: "QXRT7K",
      reservationStatus: "http://schema.org/Confirmed",
      reservationFor: {
        "@type": "Flight",
        airline: { "@type": "Airline", name: "Delta", iataCode: "DL" },
        ...over,
      },
    });
    const found = markedBookings(
      ld([
        flight({
          flightNumber: "DL5123",
          departureAirport: { name: "New York-Kennedy", iataCode: "JFK" },
          departureTime: "2027-01-01T08:15:00-05:00",
          arrivalAirport: { name: "Burlington", iataCode: "BTV" },
          arrivalTime: "2027-01-01T09:40:00-05:00",
        }),
        flight({
          flightNumber: "5130",
          departureAirport: { name: "Burlington", iataCode: "BTV" },
          departureTime: "2027-01-03T17:05:00-05:00",
          arrivalAirport: { name: "New York-Kennedy", iataCode: "JFK" },
          arrivalTime: "2027-01-03T18:32:00-05:00",
        }),
      ]),
    );
    expect(found?.plans).toHaveLength(2);
    expect(found?.plans[0]).toMatchObject({
      title: "Flight to BTV",
      category: "travel",
      day: "2027-01-01",
      start_time: "08:15",
      end_time: "09:40",
      location: "JFK airport",
      confirmation: "QXRT7K",
      entry: "Boarding pass",
      entry_ready: false,
      notes: "Delta 5123 · JFK to BTV",
    });
    expect(found?.plans[1].day).toBe("2027-01-03");
  });

  it("keeps the day a journey through the night arrives on", () => {
    const found = markedBookings(
      ld({
        "@graph": [
          {
            "@type": "https://schema.org/TrainReservation",
            reservationId: "7C01FE",
            reservationFor: {
              "@type": "TrainTrip",
              provider: { "@type": "Organization", name: "Amtrak" },
              trainName: "Night Owl",
              trainNumber: "67",
              departureStation: { name: "Boston South Station" },
              departureTime: "2027-01-01T21:30:00-05:00",
              arrivalStation: { name: "Washington Union Station" },
              arrivalTime: "2027-01-02T07:06:00-05:00",
            },
          },
        ],
      }),
    );
    expect(found?.plans[0]).toMatchObject({
      title: "Train to Washington Union Station",
      category: "travel",
      day: "2027-01-01",
      start_time: "21:30",
      end_day: "2027-01-02",
      end_time: "07:06",
      location: "Boston South Station",
      confirmation: "7C01FE",
      entry: "Amtrak eTicket",
      notes:
        "Amtrak train 67 · Boston South Station to Washington Union Station",
    });
  });

  it("reads a stay, whichever way its days are named", () => {
    const hotel = {
      "@type": "LodgingBusiness",
      name: "Snowdrift Inn",
      telephone: "802-555-0110",
      address: "45 Depot Street, Stowe, VT 05672",
    };
    const stay = (days: object) =>
      markedBookings(
        ld({ "@type": "LodgingReservation", reservationFor: hotel, ...days }),
      )?.plans[0];
    const expected = {
      title: "Snowdrift Inn",
      category: "lodging",
      day: "2027-01-01",
      start_time: "15:00",
      end_day: "2027-01-03",
      end_time: "11:00",
      location: "45 Depot Street, Stowe, VT 05672",
      phone: "802-555-0110",
    };
    expect(
      stay({
        checkinTime: "2027-01-01T15:00:00-05:00",
        checkoutTime: "2027-01-03T11:00:00-05:00",
      }),
    ).toMatchObject(expected);
    expect(
      stay({
        checkinDate: "2027-01-01T15:00:00-05:00",
        checkoutDate: "2027-01-03T11:00:00-05:00",
      }),
    ).toMatchObject(expected);
    expect(
      stay({ checkinDate: "2027-01-01", checkoutDate: "2027-01-03" }),
    ).toMatchObject({ day: "2027-01-01", start_time: null, end_time: null });
  });

  it("reads tickets to an event", () => {
    const found = markedBookings(
      ld({
        "@type": "EventReservation",
        reservationNumber: "E-3310",
        reservationFor: {
          "@type": "MusicEvent",
          name: "Fiddles by the Fire",
          startDate: "2027-01-02T20:00:00-05:00",
          endDate: "2027-01-02T22:30:00-05:00",
          location: {
            "@type": "Place",
            name: "Spruce Hall",
            address: {
              streetAddress: "122 Hourglass Drive",
              addressLocality: "Stowe",
              addressRegion: "VT",
            },
          },
        },
      }),
    );
    expect(found?.plans[0]).toMatchObject({
      title: "Fiddles by the Fire",
      category: "activity",
      day: "2027-01-02",
      start_time: "20:00",
      end_time: "22:30",
      location: "Spruce Hall, 122 Hourglass Drive, Stowe, VT",
      confirmation: "E-3310",
      entry: "Ticket",
    });
  });

  it("offers no plan for a cancelled booking, and says which it was", () => {
    const found = markedBookings(
      ld({
        ...TABLE,
        reservationStatus: "http://schema.org/ReservationCancelled",
      }),
    );
    expect(found).toEqual({ plans: [], cancelled: ["50318"] });
  });

  it("leaves a time given for another clock to the reader of the words", () => {
    expect(
      markedBookings(ld({ ...TABLE, startTime: "2027-01-03T00:30:00Z" })),
    ).toBeNull();
  });

  it("never takes the link that cancels, or one that is not https", () => {
    const { modifyReservationUrl: _, ...rest } = TABLE;
    expect(markedBookings(ld(rest))?.plans[0].url).toBeNull();
    expect(
      markedBookings(ld({ ...rest, url: "javascript:alert(1)" }))?.plans[0].url,
    ).toBeNull();
  });

  it("finds nothing where nothing is marked, or the marking is broken", () => {
    expect(markedBookings("<p>Your table is booked.</p>")).toBeNull();
    expect(
      markedBookings(
        '<script type="application/ld+json">{"@type": "Food</script>',
      ),
    ).toBeNull();
    expect(
      markedBookings(ld({ "@type": "Organization", name: "OpenTable" })),
    ).toBeNull();
    expect(
      markedBookings(ld({ "@type": "FoodEstablishmentReservation" })),
    ).toBeNull();
    expect(markedBookings(ld(null))).toBeNull();
  });
});
