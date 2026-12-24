<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MediaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'type' => $this->type,
            'genre' => $this->genre,
            'rating' => $this->rating,
            'release_year' => $this->release_year,
            'creator' => $this->creator,
            'total_units' => $this->total_units,
            'status' => $this->status,
            'thumbnail' => $this->thumbnail,
            // [Alur 10] Kembalikan URL publik file agar langsung bisa diakses browser
            'thumbnail_url' => $this->thumbnail
                ? url('storage/' . ltrim($this->thumbnail, '/'))
                : null,
            'collected_by' => UserResource::collection($this->whenLoaded('users')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
