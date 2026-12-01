import { registerDecorator, type ValidationArguments } from 'class-validator';

export const isPresent = (value: unknown): boolean =>
  value !== undefined && value !== null && (typeof value !== 'string' || value.trim() !== '');

/**
 * Class-level rule: at least one of `properties` must have a non-blank value.
 * class-validator has no class validators, so the rule is attached to a virtual
 * property (`virtualProperty`) that never exists in the input: `@IsOptional` on the
 * real fields cannot skip it, and `forbidNonWhitelisted` never sees it.
 */
export function AtLeastOneOf(
  properties: readonly string[],
  virtualProperty = 'criteria',
): ClassDecorator {
  return (target) => {
    registerDecorator({
      name: 'atLeastOneOf',
      target,
      propertyName: virtualProperty,
      constraints: [properties],
      options: { message: `at least one of ${properties.join(', ')} is required` },
      validator: {
        validate: (_value: unknown, args: ValidationArguments) => {
          const object = args.object as Record<string, unknown>;
          return properties.some((property) => isPresent(object[property]));
        },
      },
    });
  };
}
