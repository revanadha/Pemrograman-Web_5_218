<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class AuthController extends Controller
{
    //register
    public function register(RegisterRequest $request): JsonResponse
    {   
        $validated = $request->validated();

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            // [Alur 1] Role selalu dikunci 'user' pada registrasi publik
            'role' => 'user',
            'membership_tier' => $validated['membership_tier'] ?? 'Regular',
            'password' => $validated['password'],
        ]);

        return (new UserResource($user))
            ->additional(['message' => 'Registrasi berhasil.'])
            ->response()
            ->setStatusCode(201);
    }
    //login
    public function login(LoginRequest $request): JsonResponse
    {
        // [Alur 1, 5, 13] Verifikasi kredensial dan terbitkan token JWT
        $token = auth('api')->attempt($request->validated());

        if (! $token) {
            return response()->json([
                'message' => 'Email atau password salah.',
            ], 401);
        }

        return response()->json([
            'message' => 'Login berhasil.',
            'access_token' => $token,
            'token_type' => 'bearer',
            'expires_in' => auth('api')->factory()->getTTL() * 60,
            'user' => new UserResource(auth('api')->user()),
        ], 200);
    }
    //longout
    public function logout(): JsonResponse
    {
        // [Alur 13, 14] Blacklist token JWT agar tidak bisa dipakai ulang
        auth('api')->logout(true);

        return response()->json([
            'message' => 'Logout berhasil. Token sudah tidak berlaku.',
        ], 200);
    }

    public function me(): UserResource
    {
        return new UserResource(auth('api')->user());
    }
}
