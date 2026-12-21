import { Explorer } from "@/features/atlas/components/explorer";
import { pageMetadata, PageSchema } from "./site";

export const metadata = pageMetadata("/");

export default function Home() {
  return (
    <>
      <PageSchema path="/" />
      <Explorer />
    </>
  );
}
