/** Ticking what is ticked already is not a mistake: the other phone did it. */
export const AGAIN = {
  onConflict: "trip_id,leave_on,place,item_id,plan_id,step",
  ignoreDuplicates: true,
};
