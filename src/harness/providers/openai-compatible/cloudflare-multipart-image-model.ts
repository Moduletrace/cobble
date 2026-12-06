/**
 * Whether a Workers AI image model takes its input as a multipart form
 * rather than JSON. The FLUX.2 models (`@cf/black-forest-labs/flux-2-dev`,
 * `flux-2-klein-4b`, `flux-2-klein-9b`) declare only a `multipart` input and
 * refuse a JSON body ("required properties at '/' are 'multipart'"); they are
 * also the only ones that take reference images (`input_image_0`...). Every
 * other text-to-image model there reads a JSON body and no reference.
 */
export default function isCloudflareMultipartImageModel({ slug }: { slug: string }) {
    return /^@cf\/black-forest-labs\/flux-2-/i.test(slug.trim());
}
