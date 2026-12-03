import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from 'cloudflare:workers';

export interface AccessUser {
	email: string;
}

let cachedJwksUrl = '';
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(teamDomain: string) {
	const url = `${teamDomain.replace(/\/+$/, '')}/cdn-cgi/access/certs`;
	if (!cachedJwks || cachedJwksUrl !== url) {
		cachedJwksUrl = url;
		cachedJwks = createRemoteJWKSet(new URL(url));
	}
	return cachedJwks;
}

/**
 * Verifies Cloudflare Zero Trust Access JWT from the `Cf-Access-Jwt-Assertion` header.
 * Fails closed in production if `TEAM_DOMAIN` or `POLICY_AUD` is missing.
 */
export async function verifyAccessRequest(request: Request): Promise<AccessUser | null> {
	const url = new URL(request.url);
	const isLocalDev =
		import.meta.env.DEV && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');

	const runtimeEnv = env as typeof env & {
		TEAM_DOMAIN?: string;
		POLICY_AUD?: string;
	};

	const teamDomain = runtimeEnv.TEAM_DOMAIN?.trim();
	const policyAud = runtimeEnv.POLICY_AUD?.trim();

	const token = request.headers.get('cf-access-jwt-assertion');

	if (isLocalDev && !token) {
		return { email: 'local-dev' };
	}

	if (!teamDomain || !policyAud || !token) {
		return null;
	}

	try {
		const { payload } = await jwtVerify(token, getJwks(teamDomain), {
			issuer: teamDomain.replace(/\/+$/, ''),
			audience: policyAud,
		});
		const email = typeof payload.email === 'string' ? payload.email : 'authenticated';
		return { email };
	} catch {
		return null;
	}
}
