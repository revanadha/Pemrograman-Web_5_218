<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AddToCollectionRequest;
use App\Http\Resources\UserResource;
use App\Models\Media;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserCollectionController extends Controller
{
    public function index(Request $request, User $user): UserResource|JsonResponse
    {
        if ($denied = $this->ensureOwner($request, $user)) {
            return $denied;
        }

        $user->load('media');

        return new UserResource($user);
    }

    public function attach(AddToCollectionRequest $request, User $user): JsonResponse
    {
        if ($denied = $this->ensureOwner($request, $user)) {
            return $denied;
        }

        $mediaId = (int) $request->validated('media_id');

        if ($user->media()->where('media.id', $mediaId)->exists()) {
            return response()->json([
                'message' => 'Media tersebut sudah ada di dalam koleksi pengguna ini.',
            ], 409);
        }

        $user->media()->attach($mediaId);
        $user->load('media');

        return (new UserResource($user))
            ->additional(['message' => 'Media berhasil ditambahkan ke koleksi pengguna.'])
            ->response()
            ->setStatusCode(201);
    }

    public function detach(Request $request, User $user, Media $media): JsonResponse
    {
        if ($denied = $this->ensureOwner($request, $user)) {
            return $denied;
        }

        if (! $user->media()->where('media.id', $media->id)->exists()) {
            return response()->json([
                'message' => 'Media tidak ditemukan di dalam koleksi pengguna ini.',
            ], 404);
        }

        $user->media()->detach($media->id);

        return response()->json([
            'message' => 'Media berhasil dihapus dari koleksi pengguna.',
        ], 200);
    }

    private function ensureOwner(Request $request, User $user): ?JsonResponse
    {
        $authenticatedUser = $request->user('api') ?? $request->user();

        if (! $authenticatedUser || $authenticatedUser->id !== $user->id) {
            return response()->json([
                'message' => 'Akses ditolak. Anda hanya dapat mengelola koleksi milik Anda sendiri.',
            ], 403);
        }

        return null;
    }
}
