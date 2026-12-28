import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { RoomPicture } from "@/features/packing/room/room-picture";

export default function Loading() {
  return (
    <>
      <TitleBarLoading />
      <RoomPicture bags />
    </>
  );
}
