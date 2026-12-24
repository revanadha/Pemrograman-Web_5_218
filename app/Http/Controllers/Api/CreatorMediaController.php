<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMediaRequest;
use App\Http\Requests\UpdateMediaRequest;
use App\Http\Requests\UploadThumbnailRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class CreatorMediaController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $media = Media::query()
            ->filter($request->query('search') ?? $request->query('title'), $request->query('type'))
            ->orderBy('id')
            ->get();

        return MediaResource::collection($media);
    }

    public function store(StoreMediaRequest $request): JsonResponse
    {
        $data = $request->validated();

        // [Alur 8] Simpan file thumbnail ke disk public (storage/app/public/thumbnails)
        if ($request->hasFile('thumbnail')) {
            $data['thumbnail'] = $request->file('thumbnail')->store('thumbnails', 'public');
        } else {
            unset($data['thumbnail']);
        }

        $media = Media::create($data);

        return (new MediaResource($media))
            ->additional(['message' => 'Media berhasil ditambahkan melalui Creator Studio.'])
            ->response()
            ->setStatusCode(201);
    }

    public function show(Media $media): MediaResource
    {
        $media->load('users');

        return new MediaResource($media);
    }

    public function update(UpdateMediaRequest $request, Media $media): MediaResource
    {
        $data = $request->validated();

        // [Alur 11] Ganti thumbnail lama jika ada file baru, pertahankan jika kosong
        if ($request->hasFile('thumbnail')) {
            $data['thumbnail'] = $this->replaceThumbnail($media, $request->file('thumbnail'));
        } else {
            unset($data['thumbnail']);
        }

        $media->update($data);

        return (new MediaResource($media->fresh()))
            ->additional(['message' => 'Data media berhasil diperbarui melalui Creator Studio.']);
    }

    public function uploadThumbnail(UploadThumbnailRequest $request, Media $media): MediaResource
    {
        $path = $this->replaceThumbnail($media, $request->file('thumbnail'));
        $media->update(['thumbnail' => $path]);

        return (new MediaResource($media->fresh()))
            ->additional(['message' => 'Thumbnail media berhasil diunggah.']);
    }

    // [Alur 11] Hapus media beserta file thumbnailnya dari disk public
    public function destroy(Media $media): JsonResponse
    {
        if ($media->thumbnail && Storage::disk('public')->exists($media->thumbnail)) {
            Storage::disk('public')->delete($media->thumbnail);
        }

        $media->delete();

        return response()->json([
            'message' => 'Media berhasil dihapus dari katalog FlipPlay.',
        ], 200);
    }

    private function replaceThumbnail(Media $media, UploadedFile $file): string
    {
        if ($media->thumbnail && Storage::disk('public')->exists($media->thumbnail)) {
            Storage::disk('public')->delete($media->thumbnail);
        }

        return $file->store('thumbnails', 'public');
    }
}
