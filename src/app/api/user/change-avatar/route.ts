// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import UserModel from "@/model/User";
import { uploadToCloudinary } from "@/helpers/uploadToCloudinary";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function PUT(req: Request) {
  try {
    // Check the login before reading (possibly large) upload data.
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const formData = await req.formData().catch(() => null);
    const file = formData?.get("image");
    if (!(file instanceof File) || file.size === 0) {
      return json({ success: false, message: "No file provided" }, 400);
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return json(
        { success: false, message: "Please upload a JPG, PNG, WebP or GIF image" },
        400
      );
    }
    if (file.size > MAX_BYTES) {
      return json({ success: false, message: "Image must be 5 MB or smaller" }, 400);
    }

    const base64Data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const fileUri = `data:${file.type};base64,${base64Data}`;

    const uploadResult = await uploadToCloudinary(fileUri, file.name);
    const imageUrl = uploadResult.success ? uploadResult.result?.secure_url : undefined;
    if (!imageUrl) {
      return json({ success: false, message: "Error uploading image" }, 500);
    }

    await UserModel.updateOne({ _id: auth.userId }, { avatar: imageUrl });

    return json({ success: true, message: "Profile picture updated successfully" });
  } catch (error) {
    console.error("Error updating profile picture:", error);
    return json({ success: false, message: "Error updating profile picture" }, 500);
  }
}
