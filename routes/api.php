<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CreatorMediaController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\UserCollectionController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

// Public Routes
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

Route::get('/media', [MediaController::class, 'index']);
Route::get('/media/{media}', [MediaController::class, 'show']);

// [Alur 12, 14] Protected routes: wajib membawa token JWT valid
Route::middleware('auth:api')->group(function () {
    Route::prefix('auth')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
    });

    Route::get('/users', [UserController::class, 'index']);
    Route::get('/users/{user}/collection', [UserCollectionController::class, 'index']);
    Route::post('/users/{user}/collection', [UserCollectionController::class, 'attach']);
    Route::delete('/users/{user}/collection/{media}', [UserCollectionController::class, 'detach']);

    // [Alur 4, 7-11] Creator Studio: khusus akun dengan role creator
    Route::prefix('creator')->middleware('role:creator')->group(function () {
        Route::get('/media', [CreatorMediaController::class, 'index']);
        Route::post('/media', [CreatorMediaController::class, 'store']);
        Route::get('/media/{media}', [CreatorMediaController::class, 'show']);
        Route::match(['put', 'patch'], '/media/{media}', [CreatorMediaController::class, 'update']);
        Route::post('/media/{media}/thumbnail', [CreatorMediaController::class, 'uploadThumbnail']);
        Route::delete('/media/{media}', [CreatorMediaController::class, 'destroy']);
    });
});
